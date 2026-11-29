# Adds a file (path relative to the .xcodeproj's folder) to the App target's "Copy Bundle Resources".
#   ruby add_resource.rb ios/App/App.xcodeproj App/PrivacyInfo.xcprivacy
begin
  require 'xcodeproj'
rescue LoadError
  Gem.paths = { 'GEM_HOME' => Gem.user_dir, 'GEM_PATH' => [Gem.user_dir, *Gem.path] }
  require 'xcodeproj'
end

proj_path, rel = ARGV
project = Xcodeproj::Project.open(proj_path)
target = project.targets.find { |t| t.name == 'App' } or abort 'App target not found'
group = project.main_group.find_subpath(File.dirname(rel), false) || project.main_group
name = File.basename(rel)
ref = group.files.find { |f| f.path == name } || group.new_reference(name)
target.resources_build_phase.add_file_reference(ref, true)
project.save
puts "Added #{rel} to #{target.name} resources"
